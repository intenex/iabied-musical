// Review the decoded print against the actual edit, including additional
// shots introduced by direction and framing. The raw RGB input is 320 x 180
// or 180 x 320. Work at screen scale so grain does not hide an exposure pop.
#include "apartment.hpp"
#include "coverage.hpp"
#include "direction.hpp"
#include "curtain/edit.hpp"
#include "portrait.hpp"
#include <optional>
#include <array>
#include <cstdio>
#include <stdexcept>

using namespace jf;

namespace {
constexpr int N=320*180,TILE=20;
struct Picture{
    std::array<unsigned char,N*3> pixels;
    std::array<unsigned char,N> y;
    int sum=0,black=0,clipped=0;
    // The film curve leaves a faint blue toe even at zero exposure. A
    // connected patch with that exact colour can be non-finite light
    // leaking through the lens filter. This can persist across a shot
    // without producing a luminance flash. Measure 12x12 sliding blocks.
    int dead(int width,int height)const{
        int peak=0;
        constexpr int b=12;
        int rows[b][320]{},column[320]{};
        for(int j=0;j<height;j++){
            int sum=0;
            for(int i=0;i<width;i++){
                auto a=pixels.data()+3*(j*width+i);
                int same=a[0]>=15 && a[0]<=18 && a[1]>=16 && a[1]<=18 && a[2]>=18 && a[2]<=21;
                auto& out=rows[j%b][i];
                column[i]+=same-out;
                out=same;
                sum+=column[i];
                if(i>=b)sum-=column[i-b];
                if(i<b-1||j<b-1||sum<=peak||sum<95)continue;
                // Dark hair can be just as flat. A clipped diffusion patch
                // also has a discontinuous edge where it meets the image.
                auto edge=[&](int k,int dir){
                    return y[k]<23 && y[k+dir*2]>47 && y[k+dir*3]>43;
                };
                for(int k=0;k<b;k++){
                    int right=(j-k)*width+i,bottom=j*width+i-k;
                    if((i>=b+2 && edge(right-b+1,-1)) ||
                       (i+3<width && edge(right,1)) ||
                       (j>=b+2 && edge(bottom-width*(b-1),-width)) ||
                       (j+3<height && edge(bottom,width))){
                        peak=sum;
                        if(peak==b*b)return peak;
                        break;
                    }
                }
            }
        }
        return peak;
    }
    void read(){
        if(fread(pixels.data(),1,pixels.size(),stdin)!=pixels.size())throw std::runtime_error("short frame");
        sum=black=clipped=0;
        for(int i=0;i<N;i++){
            int v=(54*pixels[i*3]+183*pixels[i*3+1]+19*pixels[i*3+2]+128)>>8;
            y[i]=v;
            sum+=v;
            black+=(v<4);clipped+=(v>251);
        }
    }
};

template<class Shots,class Blackout>
void observe(int count,bool tall,Shots shots,Blackout blackout){
    int width=tall?180:320, height=tall?320:180;
    std::vector<Picture> frame(3);
    frame[0].read();
    printf("frame,shot,kind,lead,cut,blackout,mean,black,white,delta,backtrack,tile,x,y,identical,toe\n");
    for(int i=0;i<count;i++){
        Picture& cur=frame[i%3];
        if(i<count-1)frame[(i+1)%3].read();
        auto& left=frame[i>0?(i+2)%3:i%3];
        auto& right=frame[i<count-1?(i+1)%3:i%3];
        auto sh=shots(i);
        // A directed insert may share its cue's start (the pour in 16).
        // Keep the first wide frame and the last insert out of the
        // three-frame comparison, even if the cue clock reads zero.
        auto changed=[&](const auto& other){
            return sh.start!=other.start||sh.kind!=other.kind;
        };
        bool cut=i==0||changed(shots(i-1));
        bool last=i==count-1||changed(shots(i+1));
        // At each pixel, how far did the image move from the range
        // between its two neighbours? Ignore intentional hard cuts.
        int change=0,reverse=0,peak=0,px=0,py=0;
        for(int v=0;v<height;v+=TILE)for(int u=0;u<width;u+=TILE){
            int excursion=0;
            for(int b=0;b<TILE;b++){
                int k=(v+b)*width+u;
                for(int a=0;a<TILE;a++,k++){
                    int l=left.y[k],m=cur.y[k],r=right.y[k];
                    change+=abs(m-l);
                    excursion+=std::max(0,std::max(m-std::max(l,r),std::min(l,r)-m));
                }
            }
            if(last||cut)continue;
            reverse+=excursion;
            if(excursion>peak){peak=excursion;px=u;py=v;}
        }
        bool same=i>0&&cur.pixels==left.pixels;
        printf("%d,%.4f,%d,%d,%d,%.4f,%.4f,%.6f,%.6f,%.4f,%.4f,%.3f,%d,%d,%d,%d\n",
               i,sh.start,int(sh.kind),sh.lead,int(cut),double(blackout(i)),
               cur.sum/double(N),cur.black/double(N),cur.clipped/double(N),
               change/double(N),reverse/double(N),peak/double(TILE*TILE),px,py,int(same),cur.dead(width,height));
    }
    if(getchar()!=EOF)throw std::runtime_error("unexpected trailing frames");
}

void run(const string& id,bool tall){
    if(id.starts_with("studio-")){
        Role lead=castRole(id.substr(7));
        auto shots=[&](int f){
            constexpr int mark[]={0,studio::first,studio::second,studio::frames};
            int v=studio::view(f);
            return Shot{v==1?WIDE:CLOSE,mark[v]/30.f,mark[v+1]/30.f,int(lead),-1,-1,0};
        };
        return observe(studio::frames,tall,shots,[](int){return 0.f;});
    }
    Take take(id);rehearse(take);
    Coverage cam(take,tall?9.f/16:16.f/9);
    // The silent send-off has its own seven cuts on the medley marks.
    // Use those for the decoded pictures, including the whole last rise.
    std::optional<curtain::Edit> call;
    if(id=="20")call.emplace(take);
    auto shots=[&](int f){
        auto& a=take.at(f);
        return call?call->cut(a.time,take.duration):cam.shot(a);
    };
    observe(int(take.frames.size()),tall,shots,[&](int f){return take.at(f).blackout;});
}
}
int main(int argc,char** argv){
    try{
        if(argc!=3||(string(argv[2])!="portrait"&&string(argv[2])!="landscape"))
            throw std::runtime_error("continuity ID landscape|portrait");
        run(argv[1],string(argv[2])=="portrait");
    }catch(const std::exception& e){fprintf(stderr,"continuity: %s\n",e.what());return 1;}
}
