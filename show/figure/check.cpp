// Plays June and Felix films without drawing them and lists the frames where clothes misbehave.
//   check FILM[:FROM:TO] ...    prints, for each performer and garment, the worst shaking, stretching and sinking and where they are
#include "../june-felix/sequence.hpp"
#include <cstdio>
using namespace jf;using namespace jf::figure;
struct Worst {float v=0;int at=0;string where;void see(float x,int i){if(x>v){v=x;at=i;}}};
int main(int argc,char** argv){
    setenv("FIGURE","1",1);
    for(int a=1;a<argc;a++){
        string id=argv[a];int from=0,to=INT_MAX;
        if(auto c=id.find(':');c!=string::npos){sscanf(id.c_str()+c,":%d:%d",&from,&to);id=id.substr(0,c);}
        Take take(id);Book::prepare(take);to=std::min(to,int(take.frames.size()));
        vector<std::future<string>> jobs;
        for(int j=0;j<4;j++)jobs.push_back(std::async(std::launch::async,[&,j]{
            bool seen=false;for(int i=from;i<to&&!seen;i++)seen=take.at(i).actor[j].visible;
            if(!seen)return string();
            Filmed f(take,j);f.dresser=std::make_unique<Dresser>(Look::everyday(Role(j)));
            auto& d=*f.dresser;auto& body=d.look.body;size_t layers=d.cloth.size();
            vector<Worst> shake(layers),pull(layers),sink(layers);vector<int> shaken(layers,0);
            vector<vector<V>> was[2];int run=0;string out;
            auto t0=std::chrono::steady_clock::now();int count=0;
            for(int i=from;i<to;i++){
                if(!take.at(i).actor[j].visible){run=0;continue;}
                if(f.since[i]==i)run=0;
                auto film=[&](int k){return body.fit(take.at(k).actor[j]);};
                auto x=d.at(i,f.since[i],film,kitchen(take.at(i)));count++;
                for(size_t l=0;l<layers;l++){
                    auto& g=d.cloth[l].g;auto& now=x[l];
                    // where on the performer a point is: its strongest bone, and its place seen from the hips
                    auto place=[&](int k){
                        int b=0;for(int q=1;q<4;q++)if(g.weight[4*k+q]>g.weight[4*k+b])b=q;
                        V p=film(i).bone[HIPS].local(now[k]),c=g.cut[k];char t[160];
                        snprintf(t,sizeof t,"bone %d hips %+.0f %+.0f %+.0f cut %+.0f %.0f %+.0f on %d by %d h %.1f",g.bone[4*k+b],p.x,p.y,p.z,c.x,c.y,c.z,body.part[d.cloth[l].own[k]],d.cloth[l].near[k]<0?-1:int(body.part[d.cloth[l].near[k]]),[&]{V m;return d.skin.height(d.cloth[l].own[k],now[k],m);}());
                        return string(t);
                    };
                    if(run>=2){
                        // how much each point's speed changed, and leave out what its neighbours did too
                        vector<float> all;
                        for(size_t e=0;e<g.edge.size();e+=2){
                            int p=g.edge[e],q=g.edge[e+1];auto acc=[&](int k){return now[k]-2*was[0][l][k]+was[1][l][k];};
                            all.push_back(len(acc(p)-acc(q)));
                        }
                        std::nth_element(all.begin(),all.end()-all.size()/200,all.end());float s=*(all.end()-all.size()/200);
                        if(s>shake[l].v)for(size_t e=0,n=0;e<g.edge.size();e+=2,n++)if(n<all.size()){int p=g.edge[e],q=g.edge[e+1];auto acc=[&](int k){return now[k]-2*was[0][l][k]+was[1][l][k];};if(len(acc(p)-acc(q))>=s){shake[l].where=place(len(acc(p))>len(acc(q))?p:q);break;}}
                        shake[l].see(s,i);shaken[l]+=s>3;
                    }
                    for(size_t e=0;e<g.edge.size();e+=2){float r=len(now[g.edge[e]]-now[g.edge[e+1]])/std::max(5.f,g.length[e/2]);if(r>pull[l].v*1.05f+.02f&&r>1.6f)pull[l].where=place(g.edge[e]);pull[l].see(r,i);}
                    if(d.now==i){int deep=0;V m;for(size_t k=0;k<now.size();k++)deep+=d.skin.height(d.cloth[l].own[k],now[k],m)<-2;sink[l].see(deep,i);}
                }
                was[1]=was[0];was[0]=x;run++;
            }
            double ms=std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-t0).count()/std::max(1,count);
            char line[400];
            for(size_t l=0;l<layers;l++){
                snprintf(line,sizeof line,"%-16s %-6s %-6s shake %5.1f mm at %6.2fs (%4d frames)   stretch x%4.2f at %6.2fs   %4d sunk at %6.2fs   %.0f ms\n",id.c_str(),people[j],d.cloth[l].g.name.c_str(),
                    shake[l].v,shake[l].at/30.,shaken[l],pull[l].v,pull[l].at/30.,int(sink[l].v),sink[l].at/30.,ms);
                out+=line;if(getenv("WHERE")){if(shake[l].v>3)out+="      shake: "+shake[l].where+"\n";if(pull[l].v>1.6f)out+="      stretch: "+pull[l].where+"\n";}
            }
            return out;
        }));
        for(auto& j:jobs)printf("%s",j.get().c_str());
        fflush(stdout);
    }
}
