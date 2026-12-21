// Compare each fitted lip edge with both ends of the moving shutter.
// Run with book IDs, or --mesh ID FRAME... to check the full film buffers.
#include "sequence.hpp"
#include <filesystem>
using namespace jf;

namespace {
constexpr int width=LipRows::columns;
struct Edge {
    V point[2][width];
    bool pressed=false;
    void read(const Pose& p,Role who){
        Head h(who,p.e,p.convergence);
        h.tissue=p.tissue;
        Frame skull=p.skull(who);
        auto mouth=h.lips(0);
        pressed=p.e.close>=.85f&&mouth.top-mouth.low<.015f;
        for(int k=0;k<width;k++)for(int side:{0,1}){
            V pos=h.skin(Head::lipAngle(k),h.mouthY,false,side==1).p.xyz;
            point[side][k]=skull.at(h.fitted(pos));
        }
    }
};
struct Stats {
    int frames=0,closed=0,split=0;
    float before=0,after=0,inside=0,drift=0,match=0;
    void gap(const LipShutter& head,V delta,V original,V revised,bool seal){
        V up=head.now.y,spin=.5f*(head.after.y-head.before.y);
        float rest=dot(up,delta);
        if(!std::isfinite(rest+len(revised)))throw std::runtime_error("Invalid lip or velocity");
        float old=0,now=0;
        // The first and last samples in the 14-sample master plus the
        // bounds of the longest possible shutter selected by JF_SHUTTER.
        constexpr float end=.42f*6.5f/14;
        for(float t:{-end,end,-.5f,.5f}){
            V axis=unit(up+spin*t);
            float room=dot(delta+t*revised,axis);
            inside=fmaxf(inside,fminf(rest,0)-room);
            if(seal){
                drift=fmaxf(drift,fabsf(room-rest));
                if(fabsf(t)==end){
                    old=fmaxf(old,dot(delta+t*original,axis));
                    now=fmaxf(now,room);
                }
            }
        }
        if(seal){
            before=fmaxf(before,old);after=fmaxf(after,now);
            if(now>.035f)split++;
            closed++;
        }
    }
    bool report(const string& id,Role who)const{
        if(frames)printf("%s,%s,%d,%d,%d,%.6f,%.6f,%.6f,%.6f,%.6f\n",id.c_str(),
            who==JUNE?"June":"Felix",frames,closed,split,before,after,drift,inside,match);
        return split==0&&drift<.012f&&inside<.024f&&match<.005f;
    }
};
bool examine(const string& id){
    Take take(id);rehearse(take);
    bool ok=true;
    for(auto role:{JUNE,FELIX}){
        Stats stats;
        Edge rows[3]{};
        auto pose=[&](int i)->const Pose&{return take.at(i).actor[role];};
        int count=int(take.frames.size());
        for(int end=0;end<count+1;end++){
            if(end<count&&pose(end).visible)rows[end%3].read(pose(end),role);
            int i=end-1;
            if(i<0||!pose(i).visible)continue;
            int lo=std::max(0,i-1),hi=std::min(count-1,i+1);
            if(!pose(lo).visible||!pose(hi).visible)continue; // zero exposure at cuts
            auto& a=rows[lo%3];auto& b=rows[i%3];auto& c=rows[hi%3];
            LipShutter head{pose(lo).bone[HEAD],pose(i).bone[HEAD],pose(hi).bone[HEAD]};
            for(int j=0;j<width;j++){
                auto speed=[&](int side){
                    V v=.5f*(c.point[side][j]-a.point[side][j]);
                    return dot(v,v)<sq(185)?v:V{};
                };
                V delta=b.point[1][j]-b.point[0][j],rate=speed(1)-speed(0);
                V shift=head.correction(delta,rate);
                stats.gap(head,delta,rate,rate+2*shift,b.pressed&&j==width/2);
            }
            ++stats.frames;
        }
        ok&=stats.report(id,role);
    }
    fflush(stdout);
    return ok;
}

// This exercises scene concatenation, the actual lip indices, inner
// lining, velocity buffer and the three-frame cache, including seeks.
bool full(const string& id,int n,char** frames){
    Playback<Book> run(id,16.f/9,14);
    if(!run.exposure.shutter)throw std::runtime_error("The shutter is disabled");
    Stats stats[2];
    for(int i=0;i<n;i++){
        int index=std::stoi(frames[i]);
        auto& b=run.prepare(index);
        auto& a=run.frame(index-1);auto& c=run.frame(index+1);
        size_t ai=0,bi=0,ci=0;
        for(auto role:{JUNE,FELIX}){
            auto& test=stats[role];
            auto length=b.lengths[role];
            if(length&&a.lengths[role]==length&&c.lengths[role]==length){
                auto pose=[&](int f)->const Pose&{return run.take.at(f).actor[role];};
                LipShutter head{pose(a.index).bone[HEAD],pose(index).bone[HEAD],pose(c.index).bone[HEAD]};
                Edge edge;edge.read(pose(index),role);
                LipRows lips=b.lips[role];
                if(!lips.top||lips.wall+(3+2*LipRows::depth)*width>length)
                    throw std::runtime_error("Bad recorded lip rows");
                auto pos=[&](size_t j){return b.mesh.v.at(bi+j).p.xyz;};
                auto raw=[&](size_t j){
                    V v=.5f*(c.mesh.v.at(ci+j).p.xyz-a.mesh.v.at(ai+j).p.xyz);
                    return dot(v,v)<sq(185)?v:V{};
                };
                auto speed=[&](size_t j){return run.exposure.velocity.at(bi+j);};
                auto pair=[&](size_t hi,size_t lo,bool seal){
                    V rate=raw(hi)-raw(lo);
                    test.gap(head,pos(hi)-pos(lo),rate,speed(hi)-speed(lo),seal);
                    V shift=speed(hi)-raw(hi);
                    test.match=fmaxf(test.match,len(shift+speed(lo)-raw(lo)));
                };
                for(int j=0;j<width;j++){
                    size_t hi=lips.top+j,lo=hi-LipRows::pitch;
                    test.match=fmaxf(test.match,len(edge.point[0][j]-pos(lo)));
                    test.match=fmaxf(test.match,len(edge.point[1][j]-pos(hi)));
                    pair(hi,lo,edge.pressed&&j==width/2);
                    size_t wall=lips.wall+j;
                    for(int row=0;row<LipRows::depth;row++){
                        size_t low=wall+(row+3)*width,high=low+width*LipRows::depth;
                        pair(high,low,false);
                        if(!row)test.match=fmaxf(test.match,len((speed(high)-raw(high))-(speed(hi)-raw(hi))));
                        if(row==LipRows::depth-1)
                            test.match=fmaxf(test.match,len((speed(low)-raw(low))-(speed(wall)-raw(wall))));
                    }
                }
                ++test.frames;
            }
            ai+=a.lengths[role];bi+=length;ci+=c.lengths[role];
        }
    }
    bool ok=stats[JUNE].report(id,JUNE);
    ok&=stats[FELIX].report(id,FELIX);
    return ok&&stats[0].frames+stats[1].frames>0;
}
}
int main(int argc,char** argv){
    try{
        puts("id,role,frames,pressed,split,raw_gap_mm,revised_gap_mm,drift_mm,added_overlap_mm,buffer_error_mm");
        if(argc>=2&&string(argv[1])=="--mesh"){
            if(argc<4)throw std::runtime_error("Expected --mesh ID FRAME...");
            return full(argv[2],argc-3,argv+3)?0:1;
        }
        vector<string> ids(argv+1,argv+argc);
        if(ids.empty()){
            namespace fs=std::filesystem;
            for(auto& f:fs::directory_iterator(fs::path(Take::prefix("")).parent_path())){
                string stem=f.path().stem().string();
                if(stem.starts_with("book-")&&f.path().extension()==".pose"&&f.is_regular_file())
                    ids.push_back(stem.substr(5));
            }
            if(ids.empty())throw std::runtime_error("Run motion.mts first");
            std::sort(ids.begin(),ids.end());
        }
        bool ok=true;
        for(auto& id:ids)ok&=examine(id);
        return ok?0:1;
    }catch(const std::exception& e){
        fprintf(stderr,"check-shutter: %s\n",e.what());return 1;
    }
}
